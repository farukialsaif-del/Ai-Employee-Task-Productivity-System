from datetime import datetime, timezone
import math
from bson import ObjectId
from app.db import db

def calculate_urgency(priority: str, deadline_str: str) -> float:
    """Calculates an urgency coefficient (0.0 - 1.0) based on priority and deadline proximity."""
    prio_weight = 0.5
    if priority == 'low':
        prio_weight = 0.2
    elif priority == 'high':
        prio_weight = 0.9

    deadline_weight = 0.5
    if deadline_str:
        try:
            deadline = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            now = datetime.now(timezone.utc)
            delta = (deadline - now).days
            
            if delta <= 1:
                deadline_weight = 1.0
            elif delta >= 14:
                deadline_weight = 0.1
            else:
                deadline_weight = 1.0 - ((delta - 1) / 13.0) * 0.9
        except Exception:
            pass

    return (prio_weight + deadline_weight) / 2.0


def get_recommendations(task_data=None, *args, **kwargs) -> list:
    """
    Evaluates all employee candidates using Multi-Factor AI Engine:
    1. Employee Workload (Active tasks: pending + accepted)
    2. Completed Tasks Volume & Speed
    3. AI Productivity Score
    4. Department Alignment
    5. Task Priority & Urgency Weighting
    6. Skills Compatibility
    """
    if not isinstance(task_data, dict):
        if isinstance(task_data, list):
            req_skills = task_data
            priority = args[0] if len(args) > 0 else 'medium'
            deadline = args[1] if len(args) > 1 else None
        else:
            req_skills = []
            priority = 'medium'
            deadline = None
        task_data = {
            'required_skills': req_skills,
            'priority': priority,
            'deadline': deadline
        }

    req_skills = task_data.get('required_skills', []) if task_data else []
    priority = task_data.get('priority', 'medium')
    deadline = task_data.get('deadline')
    target_dept = task_data.get('department', '').strip().lower()

    if isinstance(req_skills, str):
        req_skills = [s.strip() for s in req_skills.split(',') if s.strip()]

    urgency = calculate_urgency(priority, deadline)

    candidates = list(db.users.find({'role': 'employee', 'status': {'$ne': 'Inactive'}}))
    if not candidates:
        return []

    scored_list = []
    for emp in candidates:
        emp_id_str = str(emp['_id'])
        
        # 1. Fetch employee tasks
        emp_tasks = list(db.tasks.find({'assigned_to': emp_id_str}))
        active_tasks = [t for t in emp_tasks if t.get('status') in ['pending', 'accepted']]
        completed_tasks = [t for t in emp_tasks if t.get('status') == 'completed']

        # 2. Workload Score (declines as active tasks grow)
        W = len(active_tasks)
        workload_score = 100.0 / (1.0 + W * 0.8)

        # 3. Productivity Score (0.0 - 1.0 -> converted to 0-100)
        prod_score = float(emp.get('productivity_score', 0.7)) * 100.0

        # 4. Completed Tasks Volume
        C = len(completed_tasks)
        completed_volume_score = 100.0 * (1.0 - math.exp(-0.25 * C))

        # 5. Department Alignment Score
        emp_dept = (emp.get('department') or 'General').strip().lower()
        if target_dept and target_dept == emp_dept:
            dept_score = 100.0
        else:
            dept_score = 75.0

        # 6. Skill Compatibility Score
        emp_skills = [s.strip().lower() for s in emp.get('skills', [])]
        req_skills_clean = [s.strip().lower() for s in req_skills] if req_skills else []
        if req_skills_clean:
            matched = set(emp_skills).intersection(set(req_skills_clean))
            skill_score = (len(matched) / len(req_skills_clean)) * 100.0
        else:
            skill_score = 100.0

        # Dynamic Priority & Urgency Adaptive Weighting:
        # High Priority -> Weight Productivity (30%) & Skill (30%) higher
        # Low/Medium Priority -> Weight Workload Balance (30%) higher
        w_skill = 0.30
        w_prod = 0.20 + (urgency * 0.15)
        w_workload = 0.25 - (urgency * 0.10)
        w_completed = 0.15
        w_dept = 0.10

        final_score = (w_skill * skill_score) + (w_prod * prod_score) + (w_workload * workload_score) + (w_completed * completed_volume_score) + (w_dept * dept_score)
        final_score = round(max(0.0, min(100.0, final_score)), 1)

        # Build clear rationale text
        reason_parts = [
            f"Workload: {W} active tasks",
            f"Completed: {C} tasks",
            f"Productivity: {int(prod_score)}%",
            f"Dept: {emp.get('department', 'General')}"
        ]
        if req_skills_clean:
            reason_parts.insert(0, f"Skill Match: {int(skill_score)}%")

        scored_list.append({
            'employee_id': emp_id_str,
            'username': emp.get('fullname') or emp.get('username'),
            'email': emp.get('email'),
            'department': emp.get('department', 'General'),
            'position': emp.get('position', 'Staff'),
            'score': final_score,
            'workload': W,
            'completed_tasks_count': C,
            'productivity_score': int(prod_score),
            'reason': " | ".join(reason_parts)
        })

    # Sort candidates descending by match score
    scored_list.sort(key=lambda x: x['score'], reverse=True)
    return scored_list


def get_productivity_classification(score: float) -> str:
    """Classifies productivity score into performance categories."""
    if score >= 85.0:
        return 'Outstanding'
    elif score >= 70.0:
        return 'Good Execution'
    elif score >= 50.0:
        return 'Average'
    else:
        return 'Needs Improvement'


def calculate_employee_productivity_details(employee_id_str: str) -> dict:
    """
    Calculates detailed 6-Factor AI Productivity Score (0–100 scale),
    Productivity Trend, and Dynamic Improvement Suggestions.

    Factors:
    1. Completed Tasks (25%)
    2. Pending Tasks Backlog (15%)
    3. Late / Overdue Tasks Penalty (20%)
    4. Average Completion Time Speed (15%)
    5. Attendance & Activity (10%)
    6. Task Priority Weighting (15%)
    """
    default_result = {
        'score': 75.0,
        'classification': 'Good Execution',
        'trend': 'Stable',
        'trend_pct': '+0.0%',
        'factors': {
            'completed_score': 75.0,
            'pending_score': 80.0,
            'late_score': 100.0,
            'speed_score': 75.0,
            'attendance_score': 85.0,
            'priority_score': 70.0
        },
        'suggestions': [
            'Maintain consistent daily task activity to boost performance.',
            'Prioritize high-priority deliverables to increase score rating.'
        ]
    }

    if not employee_id_str:
        return default_result

    try:
        employee = db.users.find_one({'_id': ObjectId(employee_id_str)})
    except Exception:
        return default_result

    if not employee:
        return default_result

    emp_tasks = list(db.tasks.find({'assigned_to': employee_id_str}))
    now = datetime.now(timezone.utc)

    completed_tasks = [t for t in emp_tasks if t.get('status') == 'completed']
    pending_tasks = [t for t in emp_tasks if t.get('status') == 'pending']
    accepted_tasks = [t for t in emp_tasks if t.get('status') == 'accepted']
    total_tasks = len(emp_tasks)

    # 1. Completed Tasks Score (25%)
    if total_tasks > 0:
        completion_ratio = len(completed_tasks) / total_tasks
        volume_factor = 1.0 - math.exp(-0.2 * len(completed_tasks))
        completed_score = (0.7 * completion_ratio + 0.3 * volume_factor) * 100.0
    else:
        completed_score = 70.0

    # 2. Pending Tasks Backlog Score (15%)
    backlog_count = len(pending_tasks) + len(accepted_tasks)
    pending_score = max(0.0, 100.0 - (backlog_count * 12.0))

    # 3. Late / Overdue Tasks Penalty (20%)
    overdue_count = 0
    for t in emp_tasks:
        if t.get('status') in ['pending', 'accepted'] and t.get('deadline'):
            try:
                d_str = t['deadline'].split('T')[0]
                deadline_date = datetime.strptime(d_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if deadline_date < now:
                    overdue_count += 1
            except Exception:
                pass
    late_score = max(0.0, 100.0 - (overdue_count * 30.0))

    # 4. Average Completion Time Speed Score (15%)
    durations_hours = []
    for t in completed_tasks:
        c_at = t.get('created_at')
        u_at = t.get('updated_at')
        if c_at and u_at:
            if isinstance(c_at, str):
                try: c_at = datetime.fromisoformat(c_at)
                except: pass
            if isinstance(u_at, str):
                try: u_at = datetime.fromisoformat(u_at)
                except: pass
            if isinstance(c_at, datetime) and isinstance(u_at, datetime):
                if c_at.tzinfo is None: c_at = c_at.replace(tzinfo=timezone.utc)
                if u_at.tzinfo is None: u_at = u_at.replace(tzinfo=timezone.utc)
                durations_hours.append((u_at - c_at).total_seconds() / 3600.0)

    if durations_hours:
        avg_hours = sum(durations_hours) / len(durations_hours)
        speed_score = max(20.0, min(100.0, 100.0 * math.exp(-0.015 * avg_hours)))
    else:
        speed_score = 75.0

    # 5. Attendance & Activity Score (10%)
    attendance_score = 90.0 if employee.get('status') == 'Active' else 40.0

    # 6. Task Priority Weighting Score (15%)
    high_prio_completed = len([t for t in completed_tasks if t.get('priority') == 'high'])
    if completed_tasks:
        priority_score = min(100.0, 60.0 + (high_prio_completed / len(completed_tasks)) * 40.0)
    else:
        priority_score = 70.0

    # Calculate Overall Weighted Score (0–100)
    overall_score = (
        (0.25 * completed_score) +
        (0.15 * pending_score) +
        (0.20 * late_score) +
        (0.15 * speed_score) +
        (0.10 * attendance_score) +
        (0.15 * priority_score)
    )
    overall_score = round(max(0.0, min(100.0, overall_score)), 1)

    # Determine Productivity Classification
    classification = get_productivity_classification(overall_score)

    # Determine Productivity Trend
    previous_score = float(employee.get('previous_productivity_score', 0.70)) * 100.0
    score_delta = round(overall_score - previous_score, 1)

    if score_delta > 1.5:
        trend = 'Upward'
        trend_pct = f"+{score_delta}%"
    elif score_delta < -1.5:
        trend = 'Downward'
        trend_pct = f"{score_delta}%"
    else:
        trend = 'Stable'
        trend_pct = "+0.0%"

    # Generate Actionable AI Improvement Suggestions
    suggestions = []
    if overdue_count > 0:
        suggestions.append(f"⚠️ Resolve {overdue_count} overdue task(s) immediately to regain up to +{overdue_count * 15} score points.")
    if backlog_count > 3:
        suggestions.append(f"📋 Reduce pending workload backlog ({backlog_count} tasks active) to improve focus score.")
    if priority_score < 75.0:
        suggestions.append("⚡ Prioritize completing High Priority tasks first to earn maximum priority weighting bonus.")
    if completed_score < 60.0:
        suggestions.append("🎯 Complete more assigned tasks to build completion momentum.")
    if not suggestions:
        suggestions.append("🌟 Excellent productivity performance! Maintain current execution pace.")

    return {
        'score': overall_score,
        'classification': classification,
        'trend': trend,
        'trend_pct': trend_pct,
        'factors': {
            'completed_score': round(completed_score, 1),
            'pending_score': round(pending_score, 1),
            'late_score': round(late_score, 1),
            'speed_score': round(speed_score, 1),
            'attendance_score': round(attendance_score, 1),
            'priority_score': round(priority_score, 1)
        },
        'suggestions': suggestions
    }


def calculate_employee_productivity(employee_id_str: str) -> float:
    """Calculates AI Productivity Score (0 to 100) for a given employee."""
    details = calculate_employee_productivity_details(employee_id_str)
    return details['score']


def update_employee_productivity(employee_id_str: str):
    """Updates stored AI productivity score, trend, and classification in DB."""
    if not employee_id_str:
        return

    details = calculate_employee_productivity_details(employee_id_str)
    raw_score_float = round(details['score'] / 100.0, 2)

    try:
        db.users.update_one(
            {'_id': ObjectId(employee_id_str)},
            {
                '$set': {
                    'productivity_score': raw_score_float,
                    'productivity_classification': details['classification'],
                    'productivity_trend': details['trend'],
                    'productivity_trend_pct': details['trend_pct'],
                    'productivity_suggestions': details['suggestions']
                }
            }
        )
    except Exception as e:
        print(f"Failed to update employee productivity score: {e}")

