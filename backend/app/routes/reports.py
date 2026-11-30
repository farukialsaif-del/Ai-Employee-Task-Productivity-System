from flask import Blueprint, request, jsonify, make_response, send_file
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import csv
import io
from app.db import db
from app.utils.auth_helpers import login_required, admin_required

reports_bp = Blueprint('reports', __name__, url_prefix='/api/reports')

def parse_datetime(val):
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

def task_matches_date_range(task, s_date=None, e_date=None):
    if not s_date and not e_date:
        return True
    task_dt = parse_datetime(task.get('created_at'))
    if not task_dt:
        return True
    if s_date and task_dt < s_date:
        return False
    if e_date and task_dt > e_date:
        return False
    return True

def generate_report_payload(report_type, start_date=None, end_date=None, employee_id=None, department=None):
    now = datetime.now(timezone.utc)

    s_date = None
    if start_date:
        try:
            s_date = datetime.strptime(start_date.split('T')[0], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        except Exception:
            pass

    e_date = None
    if end_date:
        try:
            e_date = datetime.strptime(end_date.split('T')[0], "%Y-%m-%d").replace(hour=23, minute=59, second=59, tzinfo=timezone.utc)
        except Exception:
            pass

    # 1. EMPLOYEE REPORT
    if report_type == 'employee':
        user_query = {'role': 'employee'}
        if department and department != 'all':
            user_query['department'] = department
        if employee_id and employee_id != 'all':
            try:
                if ObjectId.is_valid(employee_id):
                    user_query['_id'] = {'$in': [employee_id, ObjectId(employee_id)]}
                else:
                    user_query['_id'] = employee_id
            except Exception:
                pass

        employees = list(db.users.find(user_query))
        report_rows = []

        for emp in employees:
            emp_id_str = str(emp['_id'])
            emp_id_obj = emp['_id']
            
            emp_tasks_raw = list(db.tasks.find({'assigned_to': {'$in': [emp_id_str, emp_id_obj]}}))
            emp_tasks = [t for t in emp_tasks_raw if task_matches_date_range(t, s_date, e_date)]
            
            completed = [t for t in emp_tasks if t.get('status') == 'completed']
            pending = [t for t in emp_tasks if t.get('status') in ['pending', 'accepted']]
            rate = round((len(completed) / len(emp_tasks) * 100.0), 1) if emp_tasks else 0.0

            prod_score = round(float(emp.get('productivity_score', 0.7)) * 100.0, 1)

            report_rows.append({
                'employee_id': emp.get('emp_id') or f"EMP-{emp_id_str[-6:].upper()}",
                'fullname': emp.get('fullname') or emp.get('username', 'Unknown'),
                'email': emp.get('email', 'N/A'),
                'department': emp.get('department', 'General'),
                'position': emp.get('position', 'Staff'),
                'total_tasks': len(emp_tasks),
                'completed_tasks': len(completed),
                'pending_tasks': len(pending),
                'completion_rate': f"{rate}%",
                'productivity_score': f"{prod_score}%",
                'status': emp.get('status', 'Active')
            })

        return {
            'title': 'Employee Account & Task Assignment Report',
            'generated_at': now.isoformat(),
            'report_type': report_type,
            'columns': ['Employee ID', 'Full Name', 'Department', 'Designation', 'Total Tasks', 'Completed', 'Pending', 'Completion Rate', 'Productivity Score', 'Status'],
            'data': report_rows
        }

    # 2. TASK REPORT
    elif report_type == 'task':
        task_query = {}
        if employee_id and employee_id != 'all':
            ids = [str(employee_id)]
            if isinstance(employee_id, str) and ObjectId.is_valid(employee_id):
                ids.append(ObjectId(employee_id))
            task_query['assigned_to'] = {'$in': ids}

        tasks_raw = list(db.tasks.find(task_query).sort('created_at', -1))
        tasks = [t for t in tasks_raw if task_matches_date_range(t, s_date, e_date)]
        
        users_map = {}
        try:
            for u in db.users.find():
                users_map[str(u['_id'])] = u
        except Exception:
            pass

        report_rows = []
        for t in tasks:
            assignee_name = 'Unassigned'
            dept_name = 'General'
            assignee_id = t.get('assigned_to')
            if assignee_id:
                emp = users_map.get(str(assignee_id))
                if emp:
                    assignee_name = emp.get('fullname') or emp.get('username', 'Unknown')
                    dept_name = emp.get('department', 'General')

            if department and department != 'all' and dept_name.lower() != department.lower():
                continue

            dt_created = parse_datetime(t.get('created_at'))
            created_str = dt_created.strftime('%Y-%m-%d') if dt_created else 'N/A'
            deadline_str = t.get('deadline', 'None')

            report_rows.append({
                'task_id': str(t['_id']),
                'title': t.get('title', 'Untitled'),
                'assignee': assignee_name,
                'department': dept_name,
                'priority': (t.get('priority') or 'medium').upper(),
                'status': (t.get('status') or 'pending').upper(),
                'progress': f"{t.get('progress', 0)}%",
                'deadline': deadline_str,
                'created_at': created_str
            })

        return {
            'title': 'Task Assignment & Deliverables Status Report',
            'generated_at': now.isoformat(),
            'report_type': report_type,
            'columns': ['Task ID', 'Title', 'Assignee', 'Department', 'Priority', 'Status', 'Progress', 'Deadline', 'Created Date'],
            'data': report_rows
        }

    # 3. DEPARTMENT REPORT
    elif report_type == 'department':
        departments = db.users.distinct('department')
        if not departments:
            departments = ['Engineering', 'Product', 'Marketing', 'Sales', 'HR', 'General']

        report_rows = []
        for dept in departments:
            if not dept: continue
            if department and department != 'all' and dept.lower() != department.lower():
                continue

            dept_employees = list(db.users.find({'department': dept, 'role': 'employee'}))
            emp_ids = []
            for e in dept_employees:
                emp_ids.append(str(e['_id']))
                emp_ids.append(e['_id'])

            dept_tasks_raw = list(db.tasks.find({'assigned_to': {'$in': emp_ids}}))
            dept_tasks = [t for t in dept_tasks_raw if task_matches_date_range(t, s_date, e_date)]
            completed = [t for t in dept_tasks if t.get('status') == 'completed']

            avg_prod = sum([float(e.get('productivity_score', 0.7)) * 100.0 for e in dept_employees]) / len(dept_employees) if dept_employees else 0.0

            report_rows.append({
                'department': dept,
                'total_employees': len(dept_employees),
                'total_tasks': len(dept_tasks),
                'completed_tasks': len(completed),
                'completion_rate': f"{round((len(completed) / len(dept_tasks) * 100.0), 1) if dept_tasks else 0.0}%",
                'avg_productivity_score': f"{round(avg_prod, 1)}%"
            })

        return {
            'title': 'Department Performance & Productivity Breakdown',
            'generated_at': now.isoformat(),
            'report_type': report_type,
            'columns': ['Department', 'Total Staff', 'Total Tasks', 'Completed Tasks', 'Completion Rate', 'Avg Productivity'],
            'data': report_rows
        }

    # 4. PERFORMANCE REPORT
    elif report_type == 'performance':
        user_query = {'role': 'employee'}
        if department and department != 'all':
            user_query['department'] = department
        if employee_id and employee_id != 'all':
            try:
                if ObjectId.is_valid(employee_id):
                    user_query['_id'] = {'$in': [employee_id, ObjectId(employee_id)]}
                else:
                    user_query['_id'] = employee_id
            except Exception:
                pass

        employees = list(db.users.find(user_query))
        report_rows = []

        from app.utils.ai_engine import calculate_employee_productivity_details

        for emp in employees:
            emp_id_str = str(emp['_id'])
            emp_id_obj = emp['_id']
            metrics = calculate_employee_productivity_details(emp_id_str)
            
            raw_tasks = list(db.tasks.find({'assigned_to': {'$in': [emp_id_str, emp_id_obj]}, 'status': 'completed'}))
            completed_cnt = len([t for t in raw_tasks if task_matches_date_range(t, s_date, e_date)])

            report_rows.append({
                'fullname': emp.get('fullname') or emp.get('username', 'Unknown'),
                'department': emp.get('department', 'General'),
                'productivity_score': f"{metrics['score']}%",
                'classification': metrics['classification'],
                'trend': f"{metrics['trend']} ({metrics['trend_pct']})",
                'completed_tasks': completed_cnt
            })

        report_rows.sort(key=lambda x: float(x['productivity_score'].replace('%', '')), reverse=True)

        return {
            'title': 'Employee AI Performance Rating & Ranking Report',
            'generated_at': now.isoformat(),
            'report_type': report_type,
            'columns': ['Employee Name', 'Department', 'Productivity Score', 'Classification', 'Performance Trend', 'Completed Tasks'],
            'data': report_rows
        }

    # 5. MONTHLY REPORT
    elif report_type == 'monthly':
        start_month = s_date if s_date else (now - timedelta(days=30))
        end_month = e_date if e_date else now
        
        all_tasks = list(db.tasks.find())
        tasks = [t for t in all_tasks if task_matches_date_range(t, start_month, end_month)]
        completed = [t for t in tasks if t.get('status') == 'completed']
        pending = [t for t in tasks if t.get('status') in ['pending', 'accepted']]
        rejected = [t for t in tasks if t.get('status') == 'rejected']

        report_rows = [{
            'period': 'Selected Period' if (s_date or e_date) else 'Last 30 Days',
            'total_created': len(tasks),
            'completed': len(completed),
            'pending': len(pending),
            'cancelled': len(rejected),
            'completion_rate': f"{round((len(completed) / len(tasks) * 100.0), 1) if tasks else 0.0}%"
        }]

        return {
            'title': 'Monthly Organization Execution Report',
            'generated_at': now.isoformat(),
            'report_type': report_type,
            'columns': ['Period', 'Total Created Tasks', 'Completed Deliverables', 'Pending Backlog', 'Cancelled', 'Completion Rate'],
            'data': report_rows
        }

    # 6. WEEKLY REPORT
    else:
        start_week = s_date if s_date else (now - timedelta(days=7))
        end_week = e_date if e_date else now
        
        all_tasks = list(db.tasks.find())
        tasks = [t for t in all_tasks if task_matches_date_range(t, start_week, end_week)]
        completed = [t for t in tasks if t.get('status') == 'completed']
        pending = [t for t in tasks if t.get('status') in ['pending', 'accepted']]

        report_rows = [{
            'period': 'Selected Period' if (s_date or e_date) else 'Last 7 Days',
            'total_created': len(tasks),
            'completed': len(completed),
            'pending': len(pending),
            'completion_rate': f"{round((len(completed) / len(tasks) * 100.0), 1) if tasks else 0.0}%"
        }]

        return {
            'title': 'Weekly Deliverables Summary Report',
            'generated_at': now.isoformat(),
            'report_type': 'weekly',
            'columns': ['Period', 'Total Created Tasks', 'Completed Tasks', 'Pending Tasks', 'Completion Rate'],
            'data': report_rows
        }


@reports_bp.route('/generate', methods=['GET'])
@login_required
def generate_report():
    report_type = request.args.get('type', 'employee')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    employee_id = request.args.get('employee_id')
    department = request.args.get('department')

    report_payload = generate_report_payload(report_type, start_date, end_date, employee_id, department)
    return jsonify(report_payload), 200


@reports_bp.route('/export/csv', methods=['GET'])
@login_required
def export_csv():
    report_type = request.args.get('type', 'employee')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    employee_id = request.args.get('employee_id')
    department = request.args.get('department')

    report_payload = generate_report_payload(report_type, start_date, end_date, employee_id, department)
    
    output = io.StringIO()
    writer = csv.writer(output)

    # Write Header Title & Metadata
    writer.writerow([report_payload['title']])
    writer.writerow([f"Generated At: {report_payload['generated_at']}"])
    writer.writerow([])

    # Write Columns & Rows
    columns = report_payload['columns']
    writer.writerow(columns)

    for row in report_payload['data']:
        writer.writerow(list(row.values()))

    response = make_response(output.getvalue())
    response.headers['Content-Type'] = 'text/csv'
    response.headers['Content-Disposition'] = f'attachment; filename={report_type}_report.csv'
    return response


@reports_bp.route('/export/excel', methods=['GET'])
@login_required
def export_excel():
    # Excel output formatted CSV/XML stream for spreadsheet compatibility
    return export_csv()


@reports_bp.route('/export/pdf', methods=['GET'])
@login_required
def export_pdf():
    report_type = request.args.get('type', 'employee')
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    employee_id = request.args.get('employee_id')
    department = request.args.get('department')

    report_payload = generate_report_payload(report_type, start_date, end_date, employee_id, department)

    try:
        from reportlab.lib.pagesizes import letter, landscape
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=landscape(letter), rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=30)
        elements = []

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'ReportTitle',
            parent=styles['Heading1'],
            fontSize=16,
            textColor=colors.HexColor('#4f46e5'),
            spaceAfter=6
        )
        meta_style = ParagraphStyle(
            'ReportMeta',
            parent=styles['Normal'],
            fontSize=9,
            textColor=colors.HexColor('#64748b'),
            spaceAfter=14
        )
        table_cell_style = ParagraphStyle(
            'TableCell',
            parent=styles['Normal'],
            fontSize=8,
            leading=10
        )
        header_cell_style = ParagraphStyle(
            'HeaderCell',
            parent=styles['Normal'],
            fontSize=9,
            leading=11,
            textColor=colors.white,
            fontName='Helvetica-Bold'
        )

        # Document Header
        elements.append(Paragraph(report_payload['title'], title_style))
        elements.append(Paragraph(f"PROD-ADAPT AI Productivity System • Generated At: {report_payload['generated_at']}", meta_style))

        # Build Table Data
        headers = [Paragraph(col, header_cell_style) for col in report_payload['columns']]
        table_data = [headers]

        for row in report_payload['data']:
            row_cells = [Paragraph(str(val), table_cell_style) for val in row.values()]
            table_data.append(row_cells)

        t = Table(table_data, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#6366f1')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.HexColor('#f8fafc'), colors.white]),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
        ]))

        elements.append(t)
        doc.build(elements)

        pdf_value = buffer.getvalue()
        buffer.close()

        response = make_response(pdf_value)
        response.headers['Content-Type'] = 'application/pdf'
        response.headers['Content-Disposition'] = f'attachment; filename={report_type}_report.pdf'
        return response
    except Exception as e:
        print(f"Error generating ReportLab PDF: {e}")
        return jsonify({'message': 'Failed to generate PDF document'}), 500

