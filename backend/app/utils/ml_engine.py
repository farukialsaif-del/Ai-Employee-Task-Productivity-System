import numpy as np
import pandas as pd
from datetime import datetime, timezone
from bson import ObjectId
from app.db import db
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score, accuracy_score

def parse_dt(val):
    if not val:
        return None
    if isinstance(val, datetime):
        if val.tzinfo is None:
            return val.replace(tzinfo=timezone.utc)
        return val.astimezone(timezone.utc)
    if isinstance(val, str):
        try:
            val_clean = val.replace('Z', '+00:00')
            dt = datetime.fromisoformat(val_clean)
            if dt.tzinfo is None:
                return dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc)
        except Exception:
            try:
                dt = datetime.strptime(val[:10], "%Y-%m-%d")
                return dt.replace(tzinfo=timezone.utc)
            except Exception:
                return None
    return None

def train_and_predict_analytics():
    """
    Uses Pandas & Scikit-learn to train RandomForest models on MongoDB task history.
    Predicts completion times and delay risks for all active tasks.
    """
    now = datetime.now(timezone.utc)
    
    # Load tasks and users from MongoDB into pandas DataFrames
    raw_tasks = list(db.tasks.find())
    raw_users = list(db.users.find({'role': 'employee'}))
    
    if not raw_tasks:
        return {
            'trained': False,
            'message': 'No task data available in database.',
            'model_name': 'RandomForestRegressor',
            'sample_size': 0,
            'metrics': {'r2_score': 0.0, 'mae_hours': 0.0, 'accuracy': 0.0},
            'predictions': []
        }

    # Map user productivity & workload
    emp_map = {}
    for u in raw_users:
        u_id = str(u['_id'])
        prod = float(u.get('productivity_score', 0.75))
        emp_map[u_id] = {
            'name': u.get('fullname') or u.get('username', 'Employee'),
            'productivity': prod,
            'dept': u.get('department', 'General')
        }

    # Build clean DataFrame from tasks
    rows = []
    for t in raw_tasks:
        c_dt = parse_dt(t.get('created_at')) or (now - pd.Timedelta(days=5))
        u_dt = parse_dt(t.get('updated_at')) or now
        
        deadline_raw = t.get('deadline')
        d_dt = None
        if deadline_raw:
            try:
                d_dt = datetime.strptime(str(deadline_raw)[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
            except Exception:
                d_dt = c_dt + pd.Timedelta(days=3)
        else:
            d_dt = c_dt + pd.Timedelta(days=3)

        # Priority encoding
        prio_map = {'low': 1, 'medium': 2, 'high': 3, 'critical': 4}
        prio_num = prio_map.get(str(t.get('priority', 'medium')).lower(), 2)
        
        # Duration hours calculation
        duration_hrs = max(1.0, round((u_dt - c_dt).total_seconds() / 3600.0, 2))
        given_hrs = max(1.0, round((d_dt - c_dt).total_seconds() / 3600.0, 2))

        # Assignee details
        assignee_id = str(t.get('assigned_to', ''))
        emp_info = emp_map.get(assignee_id, {'productivity': 0.75, 'name': 'Staff'})

        # Delay status (1 if completed late or currently overdue, 0 otherwise)
        status = str(t.get('status', 'pending')).lower()
        is_completed = (status == 'completed')
        is_overdue = (not is_completed and now > d_dt)
        is_delayed = 1 if (is_overdue or (is_completed and u_dt > d_dt)) else 0

        rows.append({
            'id': str(t['_id']),
            'title': t.get('title', 'Task'),
            'status': status,
            'priority_num': prio_num,
            'given_hrs': given_hrs,
            'duration_hrs': duration_hrs,
            'emp_prod': emp_info['productivity'],
            'skills_cnt': len(t.get('required_skills', [])),
            'progress': t.get('progress', 0),
            'is_completed': 1 if is_completed else 0,
            'is_delayed': is_delayed,
            'assignee_id': assignee_id,
            'assignee_name': emp_info['name'],
            'deadline_str': str(deadline_raw)[:10] if deadline_raw else 'N/A'
        })

    df = pd.DataFrame(rows)

    # Train Scikit-learn RandomForestRegressor on completed tasks
    completed_df = df[df['is_completed'] == 1]
    
    reg_model = None
    clf_model = None
    trained = False
    r2 = 0.0
    mae = 0.0
    acc = 0.0

    feature_cols = ['priority_num', 'given_hrs', 'emp_prod', 'skills_cnt']

    if len(completed_df) >= 3:
        try:
            X = completed_df[feature_cols]
            y_reg = completed_df['duration_hrs']
            y_clf = completed_df['is_delayed']

            reg_model = RandomForestRegressor(n_estimators=50, random_state=42)
            reg_model.fit(X, y_reg)
            y_pred_reg = reg_model.predict(X)

            clf_model = RandomForestClassifier(n_estimators=50, random_state=42)
            clf_model.fit(X, y_clf)
            y_pred_clf = clf_model.predict(X)

            r2 = float(round(max(0.0, r2_score(y_reg, y_pred_reg)), 2))
            mae = float(round(mean_absolute_error(y_reg, y_pred_reg), 1))
            acc = float(round(accuracy_score(y_clf, y_pred_clf) * 100.0, 1))
            trained = True
        except Exception as e:
            print(f"[ML Engine] Training warning: {e}")

    # Generate ML Predictions & Delay Risk Insights for active/pending tasks
    active_df = df[df['is_completed'] == 0]
    predictions = []

    for idx, row in active_df.iterrows():
        input_feats = pd.DataFrame(
            [[row['priority_num'], row['given_hrs'], row['emp_prod'], row['skills_cnt']]],
            columns=feature_cols
        )
        
        if trained and reg_model and clf_model:
            pred_hrs = float(reg_model.predict(input_feats)[0])
            prob_arr = clf_model.predict_proba(input_feats)[0]
            if len(prob_arr) > 1:
                delay_prob = float(prob_arr[1]) * 100.0
            else:
                delay_prob = 90.0 if clf_model.classes_[0] == 1 else 10.0
            model_note = "Scikit-Learn ML Trained Prediction"
        else:
            # Baseline transparent empirical estimation
            multiplier = 1.3 if row['priority_num'] == 3 else 1.1
            pred_hrs = round(row['given_hrs'] * multiplier, 1)
            delay_prob = 75.0 if row['status'] == 'pending' else 35.0
            model_note = "Provisional Rule-Based Prediction"

        # Classify risk level
        if delay_prob > 65 or row['is_delayed'] == 1:
            risk_level = 'High Risk'
            risk_color = '#ef4444'
            recommendation = 'Consider reassigning or splitting workload to prevent deadline breach.'
        elif delay_prob > 35:
            risk_level = 'Medium Risk'
            risk_color = '#f59e0b'
            recommendation = 'Monitor daily progress slider updates closely.'
        else:
            risk_level = 'Low Risk'
            risk_color = '#22c55e'
            recommendation = 'On track for timely completion.'

        predictions.append({
            'task_id': row['id'],
            'title': row['title'],
            'assignee': row['assignee_name'],
            'status': row['status'].upper(),
            'priority': 'HIGH' if row['priority_num'] == 3 else ('LOW' if row['priority_num'] == 1 else 'MEDIUM'),
            'deadline': row['deadline_str'],
            'estimated_hrs': round(pred_hrs, 1),
            'delay_risk_pct': round(delay_prob, 1),
            'risk_level': risk_level,
            'risk_color': risk_color,
            'recommendation': recommendation,
            'prediction_method': model_note
        })

    return {
        'trained': trained,
        'algorithm': 'RandomForestRegressor & Classifier (Scikit-Learn)' if trained else 'Provisional Empirical Model (Awaiting >= 3 completed tasks)',
        'data_source': 'MongoDB Live Task History',
        'sample_size': len(completed_df),
        'total_tasks_analyzed': len(df),
        'metrics': {
            'r2_score': r2 if trained else 'N/A (Provisional)',
            'mae_hours': mae if trained else 'N/A (Provisional)',
            'accuracy': f"{acc}%" if trained else 'Heuristic Baseline'
        },
        'predictions': predictions
    }
