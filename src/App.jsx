import { Navigate, Route, Routes } from 'react-router-dom';
import { CustomerEnquiry } from './pages/CustomerEnquiry/CustomerEnquiry';
import { EnquirySuccess } from './pages/EnquirySuccess/EnquirySuccess';
import { AdminLayout } from './admin/layout/AdminLayout';
import { LoginPage } from './admin/pages/LoginPage';
import { DashboardPage } from './admin/pages/DashboardPage';
import { CustomerProfilePage, CustomersPage, EnquiriesPage, EnquiryDetailPage, ReferralPointsPage, ReferrersPage, UsersPage } from './admin/pages/CrmPages';
import { BookingsPage, ItinerariesPage, MyTasksPage, PaymentsPage, TaskDetailPage, TaskMonitoringPage, TasksPage } from './admin/pages/OpsPages';
import { ConfigurationPage, GiftsPage, TravelTipsPage, TripFilesPage, VisualizationPage, WalletsPage } from './admin/pages/TravelPages';
import { CustomerWalletPage } from './admin/pages/CustomerWalletPage';
import { CustomerDocRepoPage } from './admin/pages/CustomerDocRepoPage';
import { TripWorkspace } from './admin/workspace/TripWorkspace';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CustomerEnquiry />} />
      <Route path="/enquiry" element={<CustomerEnquiry />} />
      <Route path="/enquiry/success" element={<EnquirySuccess />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/wallet/:bookingId" element={<CustomerWalletPage />} />
      <Route path="/repo/:bookingId" element={<CustomerDocRepoPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="enquiries" element={<EnquiriesPage />} />
        <Route path="enquiries/:id" element={<EnquiryDetailPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerProfilePage />} />
        <Route path="referrers" element={<ReferrersPage />} />
        <Route path="referral-points" element={<ReferralPointsPage />} />
        <Route path="itineraries" element={<ItinerariesPage />} />
        <Route path="bookings" element={<BookingsPage />} />
        <Route path="trips/:enquiryId" element={<TripWorkspace />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="tasks/:taskId" element={<TaskDetailPage />} />
        <Route path="my-tasks" element={<MyTasksPage />} />
        <Route path="task-monitoring" element={<TaskMonitoringPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="visualization" element={<VisualizationPage />} />
        <Route path="travel-tips" element={<TravelTipsPage />} />
        <Route path="trip-files" element={<TripFilesPage />} />
        <Route path="wallets" element={<WalletsPage />} />
        <Route path="gifts" element={<GiftsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="configuration" element={<ConfigurationPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/enquiry" replace />} />
    </Routes>
  );
}
