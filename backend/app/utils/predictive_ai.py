import math
import numpy as np
from datetime import datetime, timezone, timedelta
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from app.db import db

class PredictiveAIService:
    def __init__(self):
        self.classifier = DecisionTreeClassifier(max_depth=4, random_state=42)
        self.regressor = DecisionTreeRegressor(max_depth=4, random_state=42)
        self.is_trained = False
        
    def _get_historical_dataset(self):
        """Extracts historical completion details, fallbacks to synthetic bootstraps if insufficient."""
        # 1. Fetch completed tasks
        completed_tasks = list(db.tasks.find({'status': 'completed'}))
        
        features = []
        target_missed = []
        target_duration = []
        
        for task in completed_tasks:
            assigned_to = task.get('assigned_to')
            if not assigned_to:
                continue
            
            try:
                emp = db.users.find_one({'_id': ObjectId(assigned_to)}) if isinstance(assigned_to, str) else db.users.find_one({'_id': assigned_to})
            except Exception:
                emp = None
            if not emp:
                continue
                
            prod_score = float(emp.get('productivity_score', 0.7))
            
            # Count workload at task creation/update (active tasks)
            workload = db.tasks.count_documents({
                'assigned_to': str(emp['_id']),
                'status': {'$in': ['pending', 'accepted']},
                'created_at': {'$lt': task.get('created_at')}
            })
            
            # Complexity mapping: low=0, medium=1, high=2
            comp_map = {'low': 0, 'medium': 1, 'high': 2}
            complexity = comp_map.get(task.get('complexity', 'medium'), 1)
            
            # Priority mapping: low=0, medium=1, high=2
            prio_map = {'low': 0, 'medium': 1, 'high': 2}
            priority = prio_map.get(task.get('priority', 'medium'), 1)
            
            # Expected duration window in days
            deadline_str = task.get('deadline')
            created_at = task.get('created_at')
            expected_days = 5.0
            if deadline_str and created_at:
                try:
                    deadline = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                    if created_at.tzinfo is None:
                        created_at = created_at.replace(tzinfo=timezone.utc)
                    expected_days = max(0.5, (deadline - created_at).total_seconds() / 86400.0)
                except Exception:
                    pass
            
            # Targets: actual days taken & missed deadline (1 = late, 0 = on-time)
            updated_at = task.get('updated_at')
            actual_days = 2.0
            missed = 0
            if created_at and updated_at:
                if created_at.tzinfo is None:
                    created_at = created_at.replace(tzinfo=timezone.utc)
                if updated_at.tzinfo is None:
                    updated_at = updated_at.replace(tzinfo=timezone.utc)
                actual_days = max(0.1, (updated_at - created_at).total_seconds() / 86400.0)
                
                # Check if missed deadline
                if deadline_str:
                    try:
                        deadline = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                        if updated_at > deadline:
                            missed = 1
                    except Exception:
                        pass
            
            features.append([prod_score, workload, complexity, priority, expected_days])
            target_missed.append(missed)
            target_duration.append(actual_days)
            
        # 2. Bootstrapped Synthetic Seeding if insufficient data points (< 5 completed tasks)
        if len(features) < 5:
            # Seed synthetic combinations to represent heuristic limits
            synthetic_seeds = [
                ([0.9, 0, 0, 0, 7.0], 0, 1.0),
                ([0.8, 1, 0, 1, 5.0], 0, 1.5),
                ([0.9, 0, 1, 1, 10.0], 0, 2.0),
                ([0.3, 5, 2, 2, 2.0], 1, 6.0),
                ([0.4, 4, 2, 1, 3.0], 1, 5.0),
                ([0.3, 6, 1, 2, 1.5], 1, 4.0),
                ([0.6, 2, 1, 1, 4.0], 0, 3.0),
                ([0.7, 3, 2, 1, 5.0], 1, 6.0),
                ([0.5, 3, 1, 1, 3.0], 0, 2.5),
                ([0.6, 2, 2, 2, 4.0], 1, 5.5)
            ]
            for f, m, d in synthetic_seeds:
                features.append(f)
                target_missed.append(m)
                target_duration.append(d)
                
        return np.array(features), np.array(target_missed), np.array(target_duration)

    def train_models(self):
        """Extracts datasets and fits the decision trees."""
        try:
            X, y_miss, y_dur = self._get_historical_dataset()
            self.classifier.fit(X, y_miss)
            self.regressor.fit(X, y_dur)
            self.is_trained = True
            return True
        except Exception as e:
            print(f"Error training predictive AI models: {e}")
            return False

    def predict_task(self, task, employee):
        """Predicts risk level and expected completion time for an active task."""
        if not self.is_trained:
            self.train_models()
            
        prod_score = float(employee.get('productivity_score', 0.7))
        
        # Calculate active tasks count as workload metric
        workload = db.tasks.count_documents({
            'assigned_to': str(employee['_id']),
            'status': {'$in': ['pending', 'accepted']}
        })
        
        comp_map = {'low': 0, 'medium': 1, 'high': 2}
        complexity = comp_map.get(task.get('complexity', 'medium'), 1)
        
        prio_map = {'low': 0, 'medium': 1, 'high': 2}
        priority = prio_map.get(task.get('priority', 'medium'), 1)
        
        # Expected duration window in days from creation
        deadline_str = task.get('deadline')
        created_at = task.get('created_at')
        if not created_at:
            created_at = datetime.now(timezone.utc)
        elif created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
            
        expected_days = 5.0
        deadline_dt = None
        if deadline_str:
            try:
                deadline_dt = datetime.strptime(deadline_str.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
                expected_days = max(0.5, (deadline_dt - created_at).total_seconds() / 86400.0)
            except Exception:
                pass
                
        # Vector structure matching classifier features
        feature_vector = np.array([[prod_score, workload, complexity, priority, expected_days]])
        
        # 1. Missed Deadline Predict
        predicted_miss = int(self.classifier.predict(feature_vector)[0])
        
        # 2. Expected Completion Duration
        predicted_dur = float(self.regressor.predict(feature_vector)[0])
        
        # Calculate expected completion date
        expected_completion_dt = created_at + timedelta(days=predicted_dur)
        
        # Check if overdue relative to current datetime or predicted late
        is_at_risk = False
        risk_reason = "On Track"
        
        now = datetime.now(timezone.utc)
        
        if deadline_dt:
            if now > deadline_dt:
                is_at_risk = True
                risk_reason = "Overdue: Task has already passed its deadline."
            elif predicted_miss == 1 or expected_completion_dt > deadline_dt:
                is_at_risk = True
                risk_reason = "At Risk: AI projects completion date past deadline."
        else:
            if predicted_miss == 1:
                is_at_risk = True
                risk_reason = "At Risk: Heavy active workload and low employee productivity rating."

        return {
            'is_at_risk': is_at_risk,
            'risk_reason': risk_reason,
            'predicted_duration_days': round(predicted_dur, 1),
            'expected_completion_date': expected_completion_dt.isoformat()
        }
