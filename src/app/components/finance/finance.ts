import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CsvDataService } from '../../services/csv-data.service';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const COLORS: any = {
  blue: '#4e8cff', cyan: '#22d3ee', green: '#34d399',
  purple: '#a78bfa', orange: '#fb923c', pink: '#f472b6', red: '#f87171',
  blueAlpha: 'rgba(78,140,255,0.15)', cyanAlpha: 'rgba(34,211,238,0.15)',
  greenAlpha: 'rgba(52,211,153,0.15)', purpleAlpha: 'rgba(167,139,250,0.15)',
  orangeAlpha: 'rgba(251,146,60,0.15)'
};

function formatCurrency(val: number): string {
  if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M';
  if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K';
  return '$' + val;
}

@Component({
  selector: 'app-finance',
  standalone: true,
  templateUrl: './finance.html',
  styleUrl: './finance.css'
})
export class FinanceComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('revenueExpenseChart') revenueExpenseRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('expenseBreakdownChart') expenseBreakdownRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('deptIncomeChart') deptIncomeRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('balanceSheetChart') balanceSheetRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('cashFlowChart') cashFlowRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  private data: any[] = [];

  kpiRevenue = '—';
  kpiNetIncome = '—';
  kpiAssets = '—';
  kpiEquity = '—';

  constructor(private csvService: CsvDataService) {}

  ngOnInit() {}

  ngAfterViewInit() {
    this.csvService.getFinanceData().subscribe(data => {
      this.data = data;
      this.updateKPIs();
      this.buildCharts();
    });
  }

  ngOnDestroy() {
    this.charts.forEach(c => c.destroy());
  }

  private updateKPIs() {
    const totalRevenue = this.data.reduce((s, r) => s + r.revenue, 0);
    const totalNetIncome = this.data.reduce((s, r) => s + r.net_income, 0);
    const lastAssets = this.data[this.data.length - 1].assets;
    const lastEquity = this.data[this.data.length - 1].equity;
    this.kpiRevenue = formatCurrency(totalRevenue);
    this.kpiNetIncome = formatCurrency(totalNetIncome);
    this.kpiAssets = formatCurrency(lastAssets);
    this.kpiEquity = formatCurrency(lastEquity);
  }

  private buildCharts() {
    const months = this.data.map(r => r.month);
    const revenues = this.data.map(r => r.revenue);
    const expenses = this.data.map(r => r.expenses);

    Chart.defaults.color = '#8b92a8';
    Chart.defaults.borderColor = 'rgba(42, 47, 66, 0.5)';
    Chart.defaults.font.family = "'Inter', sans-serif";

    // Chart 1: Line — Revenue vs Expenses
    this.charts.push(new Chart(this.revenueExpenseRef.nativeElement, {
      type: 'line',
      data: {
        labels: months,
        datasets: [
          { label: 'Revenue', data: revenues, borderColor: COLORS.blue, backgroundColor: COLORS.blueAlpha, borderWidth: 2.5, tension: 0.4, fill: false, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.blue },
          { label: 'Expenses', data: expenses, borderColor: COLORS.orange, backgroundColor: COLORS.orangeAlpha, borderWidth: 2.5, tension: 0.4, fill: false, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.orange }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) } } },
        scales: { y: { ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } }
      }
    }));

    // Chart 2: Doughnut — Expense Breakdown
    const expCategories: any = {};
    this.data.forEach(r => { if (r.expense_category) expCategories[r.expense_category] = (expCategories[r.expense_category] || 0) + r.expense_amount; });
    const expLabels = Object.keys(expCategories);
    const expValues = Object.values(expCategories) as number[];
    const doughnutColors = [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange, COLORS.pink, COLORS.cyan];

    this.charts.push(new Chart(this.expenseBreakdownRef.nativeElement, {
      type: 'doughnut',
      data: { labels: expLabels, datasets: [{ data: expValues, backgroundColor: doughnutColors.slice(0, expLabels.length), borderColor: '#1e2233', borderWidth: 3, hoverOffset: 8 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15, font: { size: 11 } } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + formatCurrency(ctx.parsed) } } } }
    }));

    // Chart 3: Bar — Net Income by Department
    const deptIncome: any = {};
    this.data.forEach(r => { if (r.dept) deptIncome[r.dept] = (deptIncome[r.dept] || 0) + r.net_income; });
    const deptLabels = Object.keys(deptIncome);
    const deptValues = Object.values(deptIncome) as number[];

    this.charts.push(new Chart(this.deptIncomeRef.nativeElement, {
      type: 'bar',
      data: { labels: deptLabels, datasets: [{ label: 'Net Income Contribution', data: deptValues, backgroundColor: [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange, COLORS.pink, COLORS.cyan], borderRadius: 8, borderSkipped: false, barPercentage: 0.6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: any) => 'Income: ' + formatCurrency(ctx.parsed.y) } } }, scales: { y: { ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
    }));

    // Chart 4: Stacked Bar — Balance Sheet by Quarter
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    const qIndices = [[0,1,2],[3,4,5],[6,7,8],[9,10,11]];
    const qAssets = qIndices.map(qi => qi.reduce((s, i) => s + (this.data[i] ? this.data[i].assets : 0), 0) / qi.length);
    const qLiab = qIndices.map(qi => qi.reduce((s, i) => s + (this.data[i] ? this.data[i].liabilities : 0), 0) / qi.length);
    const qEquity = qIndices.map(qi => qi.reduce((s, i) => s + (this.data[i] ? this.data[i].equity : 0), 0) / qi.length);

    this.charts.push(new Chart(this.balanceSheetRef.nativeElement, {
      type: 'bar',
      data: { labels: quarters, datasets: [
        { label: 'Assets', data: qAssets, backgroundColor: COLORS.blue, borderRadius: 4, borderSkipped: false },
        { label: 'Liabilities', data: qLiab, backgroundColor: COLORS.orange, borderRadius: 4, borderSkipped: false },
        { label: 'Equity', data: qEquity, backgroundColor: COLORS.green, borderRadius: 4, borderSkipped: false }
      ] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } } } }
    }));

    // Chart 5: Area — Cash Flow
    const cashOps = this.data.map(r => r.operating_cash_flow);
    const capex = this.data.map(r => r.capex);

    this.charts.push(new Chart(this.cashFlowRef.nativeElement, {
      type: 'line',
      data: { labels: months, datasets: [
        { label: 'Operating Cash Flow', data: cashOps, borderColor: COLORS.green, backgroundColor: COLORS.greenAlpha, borderWidth: 2.5, tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.green },
        { label: 'Capital Expenditure', data: capex, borderColor: COLORS.purple, backgroundColor: COLORS.purpleAlpha, borderWidth: 2.5, tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.purple }
      ] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) } } }, scales: { y: { ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
    }));
  }
}
