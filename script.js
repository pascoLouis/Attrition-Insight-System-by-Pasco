/* =========================================================================
   HR ATTRITION DASHBOARD LOGIC
   Data fetching, processing, and Chart.js initialization
   ========================================================================= */

const DATA_URL = "https://raw.githubusercontent.com/mrc03/IBM-HR-Analytics-Employee-Attrition-Performance/master/WA_Fn-UseC_-HR-Employee-Attrition.csv";

// App State
let rawData = [];
let filteredData = [];
let filters = {
    gender: 'All', // 'All', 'Female', 'Male'
    jobRole: 'All'
};

// Chart Instances
let charts = {};

// Colors to match CSS
const colors = {
    attrition: '#ff3366', // brighter pink
    active: '#00e5ff',    // brighter cyan
    muted: '#9ba0ab',
    bgPanel: 'rgba(26, 35, 58, 0.9)',
    gridLines: 'rgba(255, 255, 255, 0.05)',
    pallete: ['#ff3366', '#ffea00', '#00e5ff', '#b388ff', '#2979ff', '#ff7f50']
};

// --- Initialization ---

document.addEventListener('DOMContentLoaded', () => {
    initChartDefaults();
    fetchData();
    setupEventListeners();
    setupTabs();
});

function setupTabs() {
    const tabDesc = document.getElementById('tab-descriptive');
    const tabPred = document.getElementById('tab-predictive');
    const viewDesc = document.getElementById('view-descriptive');
    const viewPred = document.getElementById('view-predictive');

    tabDesc.addEventListener('click', () => {
        tabDesc.classList.add('active');
        tabPred.classList.remove('active');
        viewDesc.classList.remove('hidden');
        viewPred.classList.add('hidden');
    });

    tabPred.addEventListener('click', () => {
        tabPred.classList.add('active');
        tabDesc.classList.remove('active');
        viewPred.classList.remove('hidden');
        viewDesc.classList.add('hidden');
    });
}

function initChartDefaults() {
    Chart.defaults.color = colors.muted;
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(15, 22, 38, 0.9)';
    Chart.defaults.plugins.tooltip.titleColor = '#fff';
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(255,255,255,0.1)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
}

function fetchData() {
    Papa.parse(DATA_URL, {
        download: true,
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: function(results) {
            rawData = results.data;
            filteredData = [...rawData];
            
            populateJobRoleFilter();
            updateDashboard();
            
            // Hide Loader
            document.getElementById('loader').classList.add('hidden');
        },
        error: function(err) {
            console.error("Error parsing CSV:", err);
            alert("Failed to load HR data.");
        }
    });
}

function setupEventListeners() {
    // Gender Toggle
    const genderBtns = document.querySelectorAll('.gender-btn');
    genderBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const gender = e.currentTarget.dataset.gender;
            
            genderBtns.forEach(b => b.classList.remove('active'));
            e.currentTarget.classList.add('active');
            filters.gender = gender;
            
            applyFilters();
        });
    });

    // Job Role Select
    const roleSelect = document.getElementById('jobRoleFilter');
    roleSelect.addEventListener('change', (e) => {
        filters.jobRole = e.target.value;
        applyFilters();
    });

    // Export Report
    const btnExport = document.getElementById('btn-export');
    btnExport.addEventListener('click', () => {
        exportReport();
    });
}

function populateJobRoleFilter() {
    const roles = [...new Set(rawData.map(d => d.JobRole))].filter(Boolean).sort();
    const select = document.getElementById('jobRoleFilter');
    roles.forEach(role => {
        const option = document.createElement('option');
        option.value = role;
        option.textContent = role;
        select.appendChild(option);
    });
}

// --- Data Processing & Updating ---

function applyFilters() {
    filteredData = rawData.filter(row => {
        let matchGender = filters.gender === 'All' || row.Gender === filters.gender;
        let matchRole = filters.jobRole === 'All' || row.JobRole === filters.jobRole;
        return matchGender && matchRole;
    });
    updateDashboard();
}

function updateDashboard() {
    const attrData = filteredData.filter(d => d.Attrition === 'Yes');
    
    updateKPIs(filteredData, attrData);
    updateDemography(filteredData, attrData);
    updateRatings(filteredData, attrData);
    updateJobDetails(filteredData, attrData);
    updatePredictive(filteredData);
}

// --- Section Updates ---

function updateKPIs(all, attr) {
    const total = all.length;
    const attrition = attr.length;
    const active = total - attrition;
    const rate = total > 0 ? ((attrition / total) * 100).toFixed(1) : 0;

    animateValue('kpi-total', total);
    animateValue('kpi-attrition', attrition);
    animateValue('kpi-active', active);
    
    document.getElementById('kpi-rate').innerText = rate + '%';
}

function updateDemography(all, attr) {
    // Avg Age
    const avgAge = all.reduce((sum, d) => sum + d.Age, 0) / (all.length || 1);
    document.getElementById('avg-age').innerText = avgAge.toFixed(1);

    // Gender Stats
    const totalFemaleAttr = attr.filter(d => d.Gender === 'Female').length;
    const totalMaleAttr = attr.filter(d => d.Gender === 'Male').length;
    
    document.getElementById('attr-female').innerText = `Female ${totalFemaleAttr}`;
    document.getElementById('attr-male').innerText = `Male ${totalMaleAttr}`;

    // Age Ranges for Attrition
    const ranges = { '18-25':0, '26-35':0, '36-45':0, '46-55':0, '56+':0 };
    attr.forEach(d => {
        if(d.Age <= 25) ranges['18-25']++;
        else if(d.Age <= 35) ranges['26-35']++;
        else if(d.Age <= 45) ranges['36-45']++;
        else if(d.Age <= 55) ranges['46-55']++;
        else ranges['56+']++;
    });

    renderBarChart('ageChart', Object.keys(ranges), Object.values(ranges), colors.attrition);
}

function updateRatings(all, attr) {
    // Avg Performance
    const avgPerf = all.reduce((sum, d) => sum + d.PerformanceRating, 0) / (all.length || 1);
    document.getElementById('avg-perf').innerText = avgPerf.toFixed(1);

    // Attrition by Performance Rating
    const pRatings = { 'Low (1)':0, 'Good (2)':0, 'Excellent (3)':0, 'Outstanding (4)':0 };
    attr.forEach(d => {
        if(d.PerformanceRating === 1) pRatings['Low (1)']++;
        else if(d.PerformanceRating === 2) pRatings['Good (2)']++;
        else if(d.PerformanceRating === 3) pRatings['Excellent (3)']++;
        else if(d.PerformanceRating === 4) pRatings['Outstanding (4)']++;
    });

    renderHorizontalBarChart('performanceChart', Object.keys(pRatings), Object.values(pRatings), colors.pallete[1]);

    // Attrition by Satisfaction (JobSatisfaction + EnvironmentSatisfaction avg rounded)
    const satRatings = { 'Low':0, 'Medium':0, 'High':0, 'Very High':0 };
    let satSum = 0;
    
    all.forEach(d => satSum += ((d.JobSatisfaction + d.EnvironmentSatisfaction) / 2));
    const avgSat = satSum / (all.length || 1);
    document.getElementById('avg-satisfaction').innerText = avgSat.toFixed(1);

    attr.forEach(d => {
        const sat = Math.round((d.JobSatisfaction + d.EnvironmentSatisfaction) / 2);
        if(sat <= 1) satRatings['Low']++;
        else if(sat === 2) satRatings['Medium']++;
        else if(sat === 3) satRatings['High']++;
        else satRatings['Very High']++;
    });

    renderDoughnutChart('satisfactionChart', Object.keys(satRatings), Object.values(satRatings), colors.pallete, 'satisfaction-legend');
}

function updateJobDetails(all, attr) {
    // Avg Year of Service
    const avgYos = all.reduce((sum, d) => sum + d.YearsAtCompany, 0) / (all.length || 1);
    document.getElementById('avg-yos').innerText = avgYos.toFixed(1);

    // YOS Line Chart (grouping by YOS)
    const yosCount = {};
    attr.forEach(d => {
        yosCount[d.YearsAtCompany] = (yosCount[d.YearsAtCompany] || 0) + 1;
    });
    // Sort keys logically
    const sortedYosKeys = Object.keys(yosCount).sort((a,b) => Number(a)-Number(b)).slice(0, 15); // Top 15 years to prevent clutter
    const sortedYosVals = sortedYosKeys.map(k => yosCount[k]);

    renderLineChart('yosChart', sortedYosKeys, sortedYosVals, colors.active);

    // Avg Salary
    const avgSal = all.reduce((sum, d) => sum + d.MonthlyIncome, 0) / (all.length || 1);
    document.getElementById('avg-salary').innerText = '$' + Math.round(avgSal).toLocaleString();

    // Attrition by Salary Range
    const salRanges = { 'Up to 5k':0, '5k-10k':0, '10k-15k':0, '15k+':0 };
    attr.forEach(d => {
        if(d.MonthlyIncome <= 5000) salRanges['Up to 5k']++;
        else if(d.MonthlyIncome <= 10000) salRanges['5k-10k']++;
        else if(d.MonthlyIncome <= 15000) salRanges['10k-15k']++;
        else salRanges['15k+']++;
    });
    // Using Doughnut instead of circular gauges for simplicity and elegance
    renderDoughnutChart('salaryChart', Object.keys(salRanges), Object.values(salRanges), [colors.attrition, colors.active, colors.pallete[4], colors.pallete[1]]);


    // Attrition by Dept
    const depts = {};
    attr.forEach(d => { depts[d.Department] = (depts[d.Department] || 0) + 1; });
    renderBarChart('deptChart', Object.keys(depts), Object.values(depts), colors.active, true);

    // Attrition by Role
    const roles = {};
    attr.forEach(d => { roles[d.JobRole] = (roles[d.JobRole] || 0) + 1; });
    renderBarChart('roleChart', Object.keys(roles).map(shortenName), Object.values(roles), colors.pallete[4]);
}


// --- Predictive Updates ---
function updatePredictive(all) {
    // We only predict for CURRENTLY ACTIVE employees
    const activeData = all.filter(d => d.Attrition === 'No');

    // MOCK PREDICTIVE SCORING MODEL
    // Weights based loosely on common attrition drivers in this dataset
    // OverTime (Yes = +20), Low Job Sat (+15), Low Env Sat (+15), Low Salary (+15), Distance > 15 (+15), YOS < 2 (+10), YearsSincePromotion > 3 (+10)
    let totalRiskScore = 0;
    let highRiskCount = 0;
    let costAtRisk = 0;

    const riskDist = { 'Low (0-30%)': 0, 'Medium (31-60%)': 0, 'High (61%+)': 0 };

    // Calculate score for each active employee
    const predictedEmployees = activeData.map(d => {
        let score = 0;
        if(d.OverTime === 'Yes') score += 20;
        if(d.JobSatisfaction <= 2) score += 15;
        if(d.EnvironmentSatisfaction <= 2) score += 15;
        if(d.MonthlyIncome < 4000) score += 15;
        if(d.DistanceFromHome > 15) score += 15;
        if(d.YearsAtCompany <= 2) score += 10;
        if(d.YearsSinceLastPromotion >= 3) score += 10;

        // Cap at 95% to make it look realistic
        score = Math.min(score, 95);
        
        let status = 'low';
        if(score > 60) {
           status = 'high';
           highRiskCount++;
           costAtRisk += (d.MonthlyIncome * 6); // Est. replacement cost = 6 months salary
           riskDist['High (61%+)']++;
        } else if (score > 30) {
           status = 'medium';
           riskDist['Medium (31-60%)']++;
        } else {
           riskDist['Low (0-30%)']++;
        }

        totalRiskScore += score;

        return {
            ...d,
            riskScore: score,
            riskStatus: status
        };
    });

    const avgRisk = activeData.length > 0 ? (totalRiskScore / activeData.length) : 0;

    // Update KPIs
    animateValue('pred-active', activeData.length);
    animateValue('pred-high-risk', highRiskCount);
    document.getElementById('pred-avg-risk').innerText = Math.round(avgRisk) + '%';
    document.getElementById('pred-cost-risk').innerText = '$' + costAtRisk.toLocaleString();

    // Render Charts
    // Feature Importance Chart (Static mock weights)
    const features = ['Overtime', 'Low Salary', 'Job Dissatisfaction', 'Env Dissatisfaction', 'Commute Distance', 'Low Tenure'];
    const weights = [20, 15, 15, 15, 15, 10];
    renderHorizontalBarChart('featureImportanceChart', features, weights, colors.pallete[3]);

    // Risk Distribution
    renderDoughnutChart('riskDistChart', Object.keys(riskDist), Object.values(riskDist), [colors.active, colors.pallete[1], colors.attrition]);

    // Render Watchlist Table (Top 50 highest risk)
    const sortedPredictive = predictedEmployees.sort((a,b) => b.riskScore - a.riskScore).slice(0, 50);
    const tbody = document.getElementById('watchlist-body');
    tbody.innerHTML = '';

    sortedPredictive.forEach(emp => {
        const satAvg = Math.round((emp.JobSatisfaction + emp.EnvironmentSatisfaction) / 2);
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>#${emp.EmployeeNumber}</td>
            <td>${emp.Department}</td>
            <td>${emp.JobRole}</td>
            <td>$${emp.MonthlyIncome.toLocaleString()}</td>
            <td>${emp.OverTime}</td>
            <td>${satAvg}/4</td>
            <td style="font-weight: bold; color: ${emp.riskStatus === 'high' ? colors.attrition : colors.muted}">${emp.riskScore}%</td>
            <td><span class="risk-badge ${emp.riskStatus}">${emp.riskStatus.toUpperCase()}</span></td>
        `;
        tbody.appendChild(tr);
    });
}

// --- Chart Renderers ---

function getChartDefaults(axis = true) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: axis ? {
            x: {
                grid: { display: false },
                ticks: { color: colors.muted, font: { size: 10 } }
            },
            y: {
                grid: { color: colors.gridLines },
                ticks: { color: colors.muted, font: { size: 10 } },
                border: { dash: [4, 4] }
            }
        } : { x: { display: false }, y: { display: false } }
    };
}

function renderBarChart(canvasId, labels, data, color, horizontal = false) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    
    // Gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color}40`);

    if(charts[canvasId]) charts[canvasId].destroy();

    const options = getChartDefaults();
    if (horizontal) {
        options.indexAxis = 'y';
        options.scales = {
            x: { grid: { color: colors.gridLines }, ticks: { color: colors.muted } },
            y: { grid: { display: false }, ticks: { color: colors.muted, font: { size: 9} } }
        };
    }

    charts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: gradient,
                borderRadius: 4,
                barPercentage: 0.6
            }]
        },
        options: options
    });
}

function renderHorizontalBarChart(canvasId, labels, data, color) {
    renderBarChart(canvasId, labels, data, color, true);
}

function renderLineChart(canvasId, labels, data, color) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    
    // Gradient under line
    const gradient = ctx.createLinearGradient(0, 0, 0, 200);
    gradient.addColorStop(0, `${color}80`);
    gradient.addColorStop(1, `${color}00`);

    if(charts[canvasId]) charts[canvasId].destroy();

    charts[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                borderColor: color,
                backgroundColor: gradient,
                borderWidth: 2,
                pointBackgroundColor: color,
                pointRadius: 3,
                pointHoverRadius: 5,
                fill: true,
                tension: 0.4 // smooth curves
            }]
        },
        options: getChartDefaults()
    });
}

function renderDoughnutChart(canvasId, labels, data, colorsArr, legendId = null) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    if(charts[canvasId]) charts[canvasId].destroy();

    charts[canvasId] = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colorsArr,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: { legend: { display: false } }
        }
    });

    // Custom Legend
    if(legendId) {
        const legendContainer = document.getElementById(legendId);
        legendContainer.innerHTML = '';
        labels.forEach((label, i) => {
            const html = `<div class="legend-item">
                <div><span class="dot" style="background-color: ${colorsArr[i]}"></span> ${label}</div>
                <strong>${data[i]}</strong>
            </div>`;
            legendContainer.innerHTML += html;
        });
    }
}


// --- Utils ---
function animateValue(id, end, duration = 1000) {
    const obj = document.getElementById(id);
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * end).toLocaleString();
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

function shortenName(name) {
    const map = {
        'Research & Development': 'R&D',
        'Human Resources': 'HR',
        'Sales Representative': 'Sales Rep',
        'Laboratory Technician': 'Lab Tech',
        'Manufacturing Director': 'Mfg Dir',
        'Healthcare Representative': 'Healthcare',
        'Research Scientist': 'Scientist'
    };
    return map[name] || name;
}

function exportReport() {
    if(!filteredData || filteredData.length === 0) {
        alert("No data available to export.");
        return;
    }

    // Convert filteredData to CSV format using PapaParse
    const csvContent = Papa.unparse(filteredData);

    // Create a Blob containing the CSV data array
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    // Generate a temporary link element to trigger the download
    const link = document.createElement('a');
    if (link.download !== undefined) { 
        const url = URL.createObjectURL(blob);
        const dateStr = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `hr_attrition_report_${dateStr}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}
