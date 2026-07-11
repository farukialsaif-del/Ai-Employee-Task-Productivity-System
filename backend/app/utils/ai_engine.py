from datetime import datetime, timezone
from app.db import db

def calculate_urgency(priority: str, deadline_str: str) -> float:
    """Calculates an urgency coefficent (0.0 - 1.0) based on priority and deadline proximity."""
    # Priority weighting
    prio_weight = 0.5
    if priority == 'low':
        prio_weight = 0.2
    elif priority == 'high':
        prio_weight = 0.8

    # Deadline weighting
    deadline_weight = 0.5
    if deadline_str:
        try:
            # Check ISO format YYYY-MM-DD
            deadline = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            now = datetime.now(timezone.utc)
            delta = (deadline - now).days
            
            if delta <= 1:
                deadline_weight = 1.0 # Overdue or due tomorrow
            elif delta >= 14:
                deadline_weight = 0.1 # Far out
            else:
                # Interpolate between 1 and 14 days
                deadline_weight = 1.0 - ((delta - 1) / 13.0) * 0.9
        except Exception:
            pass # Fallback to 0.5

    # Urgency coefficient is average of priority and deadline proximity
    return (prio_weight + deadline_weight) / 2.0


def score_employee_for_task(employee: dict, active_task_count: int, required_skills: list, urgency: float) -> tuple:
    """Evaluates an employee's matching score for a task (returns score (0-100) and rationale)."""
    # 1. Skill Match Score (Jaccard similarity style)
    emp_skills = [s.strip().lower() for s in employee.get('skills', [])]
    req_skills = [s.strip().lower() for s in required_skills] if required_skills else []

    if not req_skills:
        skill_score = 1.0 # If no specific skills required, any candidate qualifies
    else:
        matched = set(emp_skills).intersection(set(req_skills))
        skill_score = len(matched) / len(req_skills)

    # 2. Workload balancing score (declines as active assignments grow)
    workload_score = 1.0 / (1.0 + active_task_count)

    # 3. Productivity rating (profile parameter)
    productivity_score = float(employee.get('productivity_score', 0.7))

    # 4. Adaptive Weighting Strategy
    # If the task has high urgency, prioritize speed/productivity over balancing workload.
    # If the task has low urgency, prioritize workload balance to distribute work evenly.
    w_skill = 0.50 # Skill compatibility is always vital (50% weight)
    
    # Dynamically allocate the remaining 50% between workload and productivity
    w_prod = 0.10 + (urgency * 0.30)
    w_workload = 0.40 - (urgency * 0.30)

    final_score = (w_skill * skill_score) + (w_prod * productivity_score) + (w_workload * workload_score)
    final_score_pct = round(final_score * 100.0, 1)

    # Compile feedback reason
    reason_parts = []
    if req_skills:
        reason_parts.append(f"Skill Match: {int(skill_score * 100)}%")
    else:
        reason_parts.append("Skills: Unrestricted")
    reason_parts.append(f"Workload: {active_task_count} tasks active")
    reason_parts.append(f"Productivity Rating: {int(productivity_score * 100)}%")

    return final_score_pct, " | ".join(reason_parts)


def get_recommendations(task_data: dict) -> list:
    """Retrieves all candidates, evaluates matching scores, and returns sorted recommendation list."""
    required_skills = task_data.get('required_skills', [])
    priority = task_data.get('priority', 'medium')
    deadline = task_data.get('deadline')

    # Fetch candidates (only standard employees)
    candidates = list(db.users.find({'role': 'employee'}))
    if not candidates:
        return []

    urgency = calculate_urgency(priority, deadline)

    scored_list = []
    for emp in candidates:
        emp_id_str = str(emp['_id'])
        
        # Calculate active tasks count (pending + accepted)
        active_count = db.tasks.count_documents({
            'assigned_to': emp_id_str,
            'status': {'$in': ['pending', 'accepted']}
        })

        score, reason = score_employee_for_task(emp, active_count, required_skills, urgency)
        
        scored_list.append({
            'employee_id': emp_id_str,
            'username': emp['username'],
            'email': emp['email'],
            'department': emp.get('department', 'General'),
            'position': emp.get('position', 'Staff'),
            'score': score,
            'reason': reason
        })

    # Sort descending by score
    scored_list.sort(key=lambda x: x['score'], reverse=True)
    return scored_list
