import React from 'react';

// Color definitions matching the main index.css theme
const COLORS = {
  completed: 'hsl(142, 70%, 45%)', // Success green
  accepted: 'hsl(190, 90%, 50%)',  // Secondary cyan
  pending: 'hsl(38, 92%, 50%)',    // Warning yellow
  rejected: 'hsl(350, 89%, 60%)'   // Danger red
};

// 1. DOUGHNUT CHART FOR STATUSES
export const StatusDoughnutChart = ({ data = {} }) => {
  const safeData = data || {};
  const values = [
    { label: 'Completed', count: Number(safeData.completed) || 0, color: COLORS.completed },
    { label: 'Active (In Progress)', count: Number(safeData.accepted) || 0, color: COLORS.accepted },
    { label: 'Pending Acceptance', count: Number(safeData.pending) || 0, color: COLORS.pending },
    { label: 'Overdue Alert', count: Number(safeData.overdue) || 0, color: '#ef4444' },
    { label: 'Rejected', count: Number(safeData.rejected) || 0, color: COLORS.rejected }
  ];

  const total = values.reduce((sum, item) => sum + item.count, 0);

  // Circle dimensions
  const r = 50;
  const cx = 80;
  const cy = 80;
  const circumference = 2 * Math.PI * r; // ~314.16

  let accumulatedPercent = 0;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: '160px', height: '160px' }}>
        <svg width="160" height="160" viewBox="0 0 160 160" style={{ transform: 'rotate(-90deg)' }}>
          {total === 0 ? (
            // Gray placeholder ring when there are no tasks
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="transparent"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="16"
            />
          ) : (
            values.map((item, index) => {
              if (item.count === 0) return null;
              const percent = total > 0 ? (item.count / total) : 0;
              const strokeDasharray = `${circumference}`;
              const strokeDashoffset = circumference - (percent * circumference);
              const rotation = accumulatedPercent * 360;
              accumulatedPercent += percent;

              return (
                <circle
                  key={index}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth="16"
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(${rotation} ${cx} ${cy})`}
                  style={{
                    transition: 'stroke-dashoffset 0.6s ease-out',
                    filter: `drop-shadow(0 0 4px ${item.color}40)`
                  }}
                />
              );
            })
          )}
        </svg>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center'
        }}>
          <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>{total}</span>
          <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: '-2px' }}>
            Total Tasks
          </p>
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '150px' }}>
        {values.map((item, index) => (
          <div key={index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: item.color }} />
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>{item.label}</span>
            </div>
            <span style={{ fontSize: '0.875rem', fontWeight: 700 }}>{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
};


// 2. TREND LINE CHART (Used for both Weekly & Monthly completions)
export const TrendLineChart = ({ labels = [], data = [], title }) => {
  const width = 360;
  const height = 180;
  const paddingX = 35;
  const paddingY = 25;

  const chartWidth = width - 2 * paddingX;
  const chartHeight = height - 2 * paddingY;

  const safeData = (Array.isArray(data) ? data : []).map(v => Number(v) || 0);
  const safeLabels = Array.isArray(labels) ? labels : [];

  const rawMax = Math.max(...safeData, 0);
  const maxVal = Math.max(rawMax, 2); // Set minimum peak scale to 2 to avoid flat zero scales

  // Generate SVG coordinate points
  const points = safeData.map((val, idx) => {
    const denom = Math.max(safeLabels.length - 1, 1);
    const x = paddingX + (idx / denom) * chartWidth;
    const y = paddingY + chartHeight - (val / maxVal) * chartHeight;
    return { x, y, value: val };
  });

  // Construct Area Path (SVG polygon closed at baseline)
  let areaPath = '';
  if (points.length > 0) {
    areaPath = `M ${points[0].x} ${paddingY + chartHeight} `;
    points.forEach(p => {
      areaPath += `L ${p.x} ${p.y} `;
    });
    areaPath += `L ${points[points.length - 1].x} ${paddingY + chartHeight} Z`;
  }

  // Construct Line Curve path
  let linePath = '';
  if (points.length > 0) {
    linePath = `M ${points[0].x} ${points[0].y} `;
    for (let i = 1; i < points.length; i++) {
      linePath += `L ${points[i].x} ${points[i].y} `;
    }
  }

  return (
    <div style={{ width: '100%' }}>
      {title && (
        <h4 style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '14px', fontWeight: 600 }}>
          {title}
        </h4>
      )}
      <div className="trend-chart-container" style={{ position: 'relative', width: '100%', height: `${height}px` }}>
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} stroke="rgba(255,255,255,0.03)" />
          <line x1={paddingX} y1={paddingY + chartHeight / 2} x2={width - paddingX} y2={paddingY + chartHeight / 2} stroke="rgba(255,255,255,0.03)" />
          <line x1={paddingX} y1={paddingY + chartHeight} x2={width - paddingX} y2={paddingY + chartHeight} stroke="rgba(255,255,255,0.08)" />

          {/* Draw Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#areaGradient)" />}

          {/* Draw Trend Line */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: 'drop-shadow(0 0 4px rgba(99, 102, 241, 0.4))' }}
            />
          )}

          {/* Interactive Plot Dots */}
          {points.map((p, idx) => (
            <g key={idx} className="chart-marker">
              <circle
                cx={p.x}
                cy={p.y}
                r="4.5"
                fill="var(--secondary)"
                stroke="var(--bg-main)"
                strokeWidth="1.5"
                style={{ cursor: 'pointer', transition: 'all 0.15s' }}
              />
              <text
                x={p.x}
                y={p.y - 10}
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="8px"
                fontWeight="700"
                className="marker-value"
                style={{ opacity: 0, pointerEvents: 'none', transition: 'opacity 0.15s' }}
              >
                {p.value}
              </text>
            </g>
          ))}

          {/* Horizontal Labels */}
          {safeLabels.map((lbl, idx) => {
            const denom = Math.max(safeLabels.length - 1, 1);
            const x = paddingX + (idx / denom) * chartWidth;
            return (
              <text
                key={idx}
                x={x}
                y={height - 8}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="9px"
                fontWeight="500"
              >
                {lbl}
              </text>
            );
          })}
        </svg>
      </div>
      <style>{`
        .chart-marker:hover circle {
          r: 6.5;
          fill: var(--text-primary);
        }
        .chart-marker:hover .marker-value {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
};


// 3. EMPLOYEE RANKINGS BAR COMPONENT
export const EmployeeRankingsList = ({ rankings = [] }) => {
  const safeRankings = Array.isArray(rankings) ? rankings : [];

  if (safeRankings.length === 0) {
    return (
      <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>
        No employee ranking data compiled yet.
      </div>
    );
  }

  const maxCompletions = Math.max(...safeRankings.map(r => Number(r?.completed_tasks) || 0), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {safeRankings.map((emp, index) => {
        if (!emp) return null;
        const completions = Number(emp.completed_tasks) || 0;
        const percentageOfMax = Math.min(100, Math.max(0, (completions / maxCompletions) * 100));
        
        return (
          <div key={emp.id || index} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8125rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{
                  fontWeight: 800,
                  color: index === 0 ? 'var(--warning)' : index === 1 ? 'var(--text-secondary)' : 'var(--text-muted)'
                }}>
                  #{index + 1}
                </span>
                <span style={{ fontWeight: 600 }}>{emp.username || 'Employee'}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>({emp.department || 'General'})</span>
              </div>
              
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                  Rating: <strong style={{ color: 'var(--secondary)' }}>{emp.productivity_score || 70}%</strong>
                </span>
                <span style={{ fontWeight: 700, color: 'var(--success)' }}>
                  {completions} Completed
                </span>
              </div>
            </div>

            {/* Horizontal Bar progress container */}
            <div style={{ 
              background: 'rgba(255, 255, 255, 0.03)', 
              height: '8px', 
              borderRadius: '4px', 
              overflow: 'hidden',
              border: '1px solid var(--border-color)' 
            }}>
              <div style={{
                background: 'linear-gradient(90deg, var(--primary), var(--secondary))',
                height: '100%',
                width: `${percentageOfMax}%`,
                borderRadius: '4px',
                transition: 'width 0.6s cubic-bezier(0.1, 1, 0.1, 1)',
                boxShadow: '0 0 10px rgba(99, 102, 241, 0.3)'
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};


// 4. VERTICAL OR HORIZONTAL BAR CHART FOR TASK DISTRIBUTION BY DEPARTMENT
export const DistributionBarChart = ({ labels = [], data = [] }) => {
  const safeLabels = Array.isArray(labels) ? labels : [];
  const safeData = Array.isArray(data) ? data : [];

  if (safeLabels.length === 0) {
    return (
      <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>
        No department distribution data available.
      </div>
    );
  }

  const numData = safeData.map(v => Number(v) || 0);
  const maxVal = Math.max(...numData, 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
      {safeLabels.map((lbl, idx) => {
        const val = numData[idx] || 0;
        const pct = Math.min(100, Math.max(0, (val / maxVal) * 100));
        return (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.8125rem' }}>
            <span style={{ width: '90px', fontWeight: 600, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {lbl}
            </span>
            <div style={{ flex: 1, background: 'rgba(255, 255, 255, 0.03)', height: '14px', borderRadius: '4px', border: '1px solid var(--border-color)', position: 'relative' }}>
              <div style={{
                background: 'linear-gradient(90deg, var(--secondary), var(--primary))',
                width: `${pct}%`,
                height: '100%',
                borderRadius: '3px',
                transition: 'width 0.6s ease-out'
              }} />
              <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.65rem', fontWeight: 800 }}>
                {val} Task(s)
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};


// 5. PROGRESS GAUGE FOR TASK COMPLETION RATE
export const CompletionGaugeChart = ({ rate = 0 }) => {
  const numRate = Math.min(100, Math.max(0, Number(rate) || 0));
  const r = 50;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (numRate / 100) * circumference;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', width: '100%' }}>
      <div style={{ position: 'relative', width: 120, height: 120 }}>
        <svg width="120" height="120" viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }}>
          {/* Base track */}
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.04)"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="transparent"
            stroke="var(--success)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.6s ease-out',
              filter: 'drop-shadow(0 0 4px rgba(34, 197, 94, 0.4))'
            }}
          />
        </svg>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          textAlign: 'center'
        }}>
          <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--success)' }}>{numRate}%</span>
          <p style={{ fontSize: '0.55rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginTop: '-2px' }}>
            Rate
          </p>
        </div>
      </div>
      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
        Percentage of all tasks successfully resolved.
      </span>
    </div>
  );
};


// 6. PRIORITY DISTRIBUTION BAR CHART
export const PriorityBarChart = ({ labels = [], data = [] }) => {
  const safeLabels = Array.isArray(labels) ? labels : [];
  const safeData = Array.isArray(data) ? data : [];

  if (safeLabels.length === 0) {
    return (
      <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '20px' }}>
        No priority distribution data available.
      </div>
    );
  }

  const priorityColors = ['#ef4444', '#f59e0b', '#3b82f6'];
  const numData = safeData.map(v => Number(v) || 0);
  const maxVal = Math.max(...numData, 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
      {safeLabels.map((lbl, idx) => {
        const val = numData[idx] || 0;
        const pct = Math.min(100, Math.max(0, (val / maxVal) * 100));
        const color = priorityColors[idx % priorityColors.length];

        return (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.8125rem' }}>
            <span style={{ width: '110px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {lbl}
            </span>
            <div style={{ flex: 1, background: 'rgba(255, 255, 255, 0.03)', height: '18px', borderRadius: '6px', border: '1px solid var(--border-color)', position: 'relative', overflow: 'hidden' }}>
              <div style={{
                background: color,
                width: `${pct}%`,
                height: '100%',
                borderRadius: '5px',
                transition: 'width 0.6s ease-out'
              }} />
              <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', fontWeight: 800 }}>
                {val} Task(s)
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
