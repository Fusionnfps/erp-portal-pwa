import { Routes } from '@angular/router';
import { PortalComponent } from './components/portal/portal';
import { FinanceComponent } from './components/finance/finance';
import { SalesComponent } from './components/sales/sales';
import { CustomersComponent } from './components/customers/customers';
import { ProductionComponent } from './components/production/production';
import { SupplyChainComponent } from './components/supply-chain/supply-chain';

export const routes: Routes = [
  { path: '', component: PortalComponent },
  { path: 'finance', component: FinanceComponent },
  { path: 'sales', component: SalesComponent },
  { path: 'customers', component: CustomersComponent },
  { path: 'production', component: ProductionComponent },
  { path: 'supply-chain', component: SupplyChainComponent },
  { path: '**', redirectTo: '' }
];
