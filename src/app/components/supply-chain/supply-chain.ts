import { Component, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CsvDataService } from '../../services/csv-data.service';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const COLORS: any = { blue: '#4e8cff', cyan: '#22d3ee', green: '#34d399', purple: '#a78bfa', orange: '#fb923c', pink: '#f472b6', red: '#f87171', blueAlpha: 'rgba(78,140,255,0.2)', greenAlpha: 'rgba(52,211,153,0.2)', purpleAlpha: 'rgba(167,139,250,0.2)', orangeAlpha: 'rgba(251,146,60,0.2)', cyanAlpha: 'rgba(34,211,238,0.2)' };
function formatCurrency(val: number): string { if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M'; if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K'; return '$' + val; }

@Component({ selector: 'app-supply-chain', standalone: true, templateUrl: './supply-chain.html', styleUrl: './supply-chain.css' })
export class SupplyChainComponent implements AfterViewInit, OnDestroy {
  @ViewChild('leadTimeBarChart') leadTimeBarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('inventoryLineChart') inventoryLineRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('supplierRadarChart') supplierRadarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('deliveryScatterChart') deliveryScatterRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('shippingPieChart') shippingPieRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  kpiLead = '—'; kpiOnTime = '—'; kpiFulfill = '—'; kpiShipping = '—';

  constructor(private csvService: CsvDataService) {}

  ngAfterViewInit() {
    this.csvService.getSupplyChainData().subscribe(data => {
      Chart.defaults.color = '#8b92a8'; Chart.defaults.borderColor = 'rgba(42, 47, 66, 0.5)'; Chart.defaults.font.family = "'Inter', sans-serif";

      this.kpiLead = (data.reduce((s: number, r: any) => s + r.lead_time_days, 0) / data.length).toFixed(1) + ' days';
      this.kpiOnTime = (data.reduce((s: number, r: any) => s + r.on_time_rate, 0) / data.length).toFixed(1) + '%';
      this.kpiFulfill = (data.reduce((s: number, r: any) => s + r.fulfillment_rate, 0) / data.length).toFixed(1) + '%';
      this.kpiShipping = formatCurrency(data.reduce((s: number, r: any) => s + r.shipping_cost, 0));

      const suppliers = [...new Set(data.map((r: any) => r.supplier))] as string[];
      const supplierColors = [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange, COLORS.pink];
      const supplierAlphas = [COLORS.blueAlpha, COLORS.greenAlpha, COLORS.purpleAlpha, COLORS.orangeAlpha, 'rgba(244,114,182,0.2)'];
      const monthOrder = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

      // Chart 1: Horizontal Bar — Supplier Lead Times
      const avgLeadBySupplier = suppliers.map(sup => { const rows = data.filter((r: any) => r.supplier === sup); return rows.reduce((s: number, r: any) => s + r.lead_time_days, 0) / rows.length; });
      this.charts.push(new Chart(this.leadTimeBarRef.nativeElement, {
        type: 'bar', data: { labels: suppliers, datasets: [{ label: 'Avg Lead Time (days)', data: avgLeadBySupplier, backgroundColor: supplierColors, borderRadius: 6, borderSkipped: false, barPercentage: 0.7 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: 'Days', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } }, y: { grid: { display: false } } } }
      }));

      // Chart 2: Line — Inventory vs Reorder Points
      const monthlyInv: any = {}, monthlyReorder: any = {};
      data.forEach((r: any) => { monthlyInv[r.month] = (monthlyInv[r.month] || 0) + r.inventory_level; monthlyReorder[r.month] = (monthlyReorder[r.month] || 0) + r.reorder_point; });
      this.charts.push(new Chart(this.inventoryLineRef.nativeElement, {
        type: 'line', data: { labels: monthOrder, datasets: [
          { label: 'Inventory Level', data: monthOrder.map(m => monthlyInv[m] || 0), borderColor: COLORS.cyan, backgroundColor: COLORS.cyanAlpha, borderWidth: 2.5, tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.cyan },
          { label: 'Reorder Point', data: monthOrder.map(m => monthlyReorder[m] || 0), borderColor: COLORS.red, backgroundColor: 'transparent', borderWidth: 2, borderDash: [6, 4], tension: 0, pointRadius: 0, fill: false }
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } } }, scales: { y: { ticks: { callback: (v: any) => v.toLocaleString() }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 3: Radar — Supplier Scorecard
      const scoreDims = ['on_time_score', 'quality_score', 'cost_score', 'flexibility_score', 'responsiveness_score'];
      const scoreLabels = ['On-Time', 'Quality', 'Cost', 'Flexibility', 'Responsiveness'];
      const radarDatasets = suppliers.map((sup, i) => {
        const rows = data.filter((r: any) => r.supplier === sup);
        const avgScores = scoreDims.map(d => rows.reduce((s: number, r: any) => s + r[d], 0) / rows.length);
        return { label: sup, data: avgScores, borderColor: supplierColors[i], backgroundColor: supplierAlphas[i], borderWidth: 2, pointRadius: 3, pointBackgroundColor: supplierColors[i] };
      });
      this.charts.push(new Chart(this.supplierRadarRef.nativeElement, {
        type: 'radar', data: { labels: scoreLabels, datasets: radarDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 10, font: { size: 10 } } } }, scales: { r: { beginAtZero: false, min: 70, max: 100, grid: { color: 'rgba(42,47,66,0.3)' }, angleLines: { color: 'rgba(42,47,66,0.3)' }, pointLabels: { font: { size: 11 } } } } }
      }));

      // Chart 4: Scatter — On-Time vs Defect Rate
      const scatterDatasets = suppliers.map((sup, i) => {
        const rows = data.filter((r: any) => r.supplier === sup);
        const points = rows.map((r: any) => ({ x: r.on_time_rate, y: r.defect_rate }));
        return { label: sup, data: points, backgroundColor: supplierColors[i] + '80', borderColor: supplierColors[i], pointRadius: 6, pointHoverRadius: 9, pointBorderWidth: 2 };
      });
      this.charts.push(new Chart(this.deliveryScatterRef.nativeElement, {
        type: 'scatter', data: { datasets: scatterDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 12, font: { size: 10 } } } }, scales: { x: { title: { display: true, text: 'On-Time Rate (%)', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } }, y: { title: { display: true, text: 'Defect Rate (%)', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } } } }
      }));

      // Chart 5: Pie — Shipping Cost by Warehouse
      const warehouseCost: any = {};
      data.forEach((r: any) => { warehouseCost[r.warehouse] = (warehouseCost[r.warehouse] || 0) + r.shipping_cost; });
      this.charts.push(new Chart(this.shippingPieRef.nativeElement, {
        type: 'pie', data: { labels: Object.keys(warehouseCost), datasets: [{ data: Object.values(warehouseCost) as number[], backgroundColor: [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange], borderColor: '#1e2233', borderWidth: 3, hoverOffset: 8 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + formatCurrency(ctx.parsed) } } } }
      }));
    });
  }

  ngOnDestroy() { this.charts.forEach(c => c.destroy()); }
}
