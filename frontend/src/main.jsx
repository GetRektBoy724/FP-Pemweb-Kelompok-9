import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import "./index.css";
import { AuthProvider } from "./context/AuthContext";
import PublicLayout from "./layouts/PublicLayout";
import PortalLayout from "./layouts/PortalLayout";

// Publik & Auth
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import RegisterOrganization from "./pages/RegisterOrganization";
import IssuesList from "./pages/IssuesList";
import IssueDetail from "./pages/IssueDetail";
import NewsList from "./pages/NewsList";
import CampaignsList from "./pages/CampaignsList";
import CampaignDetail from "./pages/CampaignDetail";

// Donatur
import DonateForm from "./pages/DonateForm";
import MyDonations from "./pages/MyDonations";

// Organisasi
import OrgDashboard from "./pages/OrgDashboard";
import OrgCampaigns from "./pages/OrgCampaigns";
import OrgReports from "./pages/OrgReports";

// Admin
import AdminDashboard from "./pages/AdminDashboard";
import AdminOrganizations from "./pages/AdminOrganizations";
import AdminCampaigns from "./pages/AdminCampaigns";
import AdminDonations from "./pages/AdminDonations";
import AdminContent from "./pages/AdminContent";
import AdminAudit from "./pages/AdminAudit";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Halaman Publik */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register-organization" element={<RegisterOrganization />} />
            <Route path="/issues" element={<IssuesList />} />
            <Route path="/issues/:id" element={<IssueDetail />} />
            <Route path="/news" element={<NewsList />} />
            <Route path="/campaigns" element={<CampaignsList />} />
            <Route path="/campaigns/:id" element={<CampaignDetail />} />
          </Route>

          {/* Portal Donatur */}
          <Route element={<PortalLayout allowedRoles={["DONOR"]} title="Portal Donatur" />}>
            <Route path="/campaigns/:id/donate" element={<DonateForm />} />
            <Route path="/my-donations" element={<MyDonations />} />
          </Route>

          {/* Portal Organisasi */}
          <Route
            element={<PortalLayout allowedRoles={["ORGANIZATION"]} title="Portal Organisasi" />}
          >
            <Route path="/organization" element={<OrgDashboard />} />
            <Route path="/organization/campaigns" element={<OrgCampaigns />} />
            <Route path="/organization/reports" element={<OrgReports />} />
            <Route path="/organization/campaigns/:id/reports" element={<OrgReports />} />
          </Route>

          {/* Portal Admin */}
          <Route element={<PortalLayout allowedRoles={["ADMIN"]} title="Panel Admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/organizations" element={<AdminOrganizations />} />
            <Route path="/admin/campaigns" element={<AdminCampaigns />} />
            <Route path="/admin/donations" element={<AdminDonations />} />
            <Route path="/admin/content" element={<AdminContent />} />
            <Route path="/admin/audit" element={<AdminAudit />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
