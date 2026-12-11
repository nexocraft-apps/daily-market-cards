import { Routes } from '@angular/router';
import { DashboardPage } from './features/dashboard/dashboard.page';

export const routes: Routes = [
  {
    path: '',
    component: DashboardPage,
    title: 'Daily Market Cards',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
